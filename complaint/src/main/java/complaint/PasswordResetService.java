package complaint;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long TOKEN_LIFETIME_MINUTES = 15;

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final RestClient resendClient;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final String resendApiKey;
    private final String frontendUrl;
    private final String mailFrom;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            RestClient.Builder restClientBuilder,
            @Value("${app.password-reset.resend-api-key:}") String resendApiKey,
            @Value("${app.password-reset.frontend-url}") String frontendUrl,
            @Value("${app.mail.from:}") String mailFrom) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.resendApiKey = resendApiKey;
        this.resendClient = restClientBuilder
                .baseUrl("https://api.resend.com")
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + resendApiKey)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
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

        if (resendApiKey == null || resendApiKey.isBlank() || mailFrom == null || mailFrom.isBlank()) {
            log.warn("Password reset email delivery is not configured (missing Resend API key or sender).");
            throw new EmailDeliveryException();
        }

        String resetUrl = frontendUrl.replaceAll("/+$", "") + "/#resetToken=" + rawToken;
        try {
            resendClient.post()
                    .uri("/emails")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new ResendEmail(
                            mailFrom,
                            List.of(user.getEmail()),
                            "Reset your Hostel Complaint Tracker password",
                            "A password reset was requested for your account. Use this link within 15 minutes:\n\n"
                                    + resetUrl + "\n\nIf you did not request this, you can ignore this email."))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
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

    private record ResendEmail(String from, List<String> to, String subject, String text) { }
}
