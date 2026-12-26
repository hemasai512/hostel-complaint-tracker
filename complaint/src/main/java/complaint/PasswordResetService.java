package complaint;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Locale;

@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long TOKEN_LIFETIME_MINUTES = 15;

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final JavaMailSender mailSender;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final String frontendUrl;
    private final String mailFrom;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            JavaMailSender mailSender,
            @Value("${app.password-reset.frontend-url}") String frontendUrl,
            @Value("${app.mail.from:}") String mailFrom) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.mailSender = mailSender;
        this.frontendUrl = frontendUrl;
        this.mailFrom = mailFrom;
    }

    @Transactional
    public void requestReset(String email) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
        if (user == null) {
            return;
        }

        tokenRepository.deleteAllByUserId(user.getId());

        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setUser(user);
        resetToken.setTokenHash(hashToken(rawToken));
        resetToken.setExpiresAt(Instant.now().plus(TOKEN_LIFETIME_MINUTES, ChronoUnit.MINUTES));
        tokenRepository.save(resetToken);

        String resetUrl = frontendUrl.replaceAll("/+$", "") + "/#resetToken=" + rawToken;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(user.getEmail());
        if (mailFrom != null && !mailFrom.isBlank()) {
            message.setFrom(mailFrom);
        }
        message.setSubject("Reset your Hostel Complaint Tracker password");
        message.setText("A password reset was requested for your account. Use this link within 15 minutes:\n\n"
                + resetUrl + "\n\nIf you did not request this, you can ignore this email.");
        try {
            mailSender.send(message);
        } catch (MailException ex) {
            log.warn("Password reset email delivery failed: {}", ex.getClass().getSimpleName());
            throw new EmailDeliveryException();
        }
    }

    @Transactional
    public boolean isTokenValid(String rawToken) {
        PasswordResetToken token = tokenRepository.findByTokenHashForUpdate(hashToken(rawToken)).orElse(null);
        if (token == null) {
            return false;
        }
        if (!token.getExpiresAt().isAfter(Instant.now())) {
            tokenRepository.delete(token);
            return false;
        }
        return true;
    }

    @Transactional
    public boolean resetPassword(String rawToken, String newPassword) {
        PasswordResetToken token = tokenRepository.findByTokenHashForUpdate(hashToken(rawToken)).orElse(null);
        if (token == null) {
            return false;
        }
        if (!token.getExpiresAt().isAfter(Instant.now())) {
            tokenRepository.delete(token);
            return false;
        }
        validatePasswordStrength(newPassword);

        User user = token.getUser();
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        tokenRepository.deleteAllByUserId(user.getId());
        return true;
    }

    private void validatePasswordStrength(String password) {
        if (password == null || password.getBytes(StandardCharsets.UTF_8).length > 72
                || password.length() < 8
                || !password.matches("(?s).*[a-z].*")
                || !password.matches("(?s).*[A-Z].*")
                || !password.matches("(?s).*\\d.*")
                || !password.matches("(?s).*[^A-Za-z0-9].*")) {
            throw new IllegalArgumentException(
                    "Password must be 8-72 bytes and include lowercase, uppercase, a number, and a symbol.");
        }
    }

    private String hashToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return "";
        }
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available.", ex);
        }
    }

    public static final class EmailDeliveryException extends RuntimeException {
    }
}
