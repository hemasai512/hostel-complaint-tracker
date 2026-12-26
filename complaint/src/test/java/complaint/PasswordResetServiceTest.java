package complaint;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordResetTokenRepository tokenRepository;

    @Mock
    private JavaMailSender mailSender;

    private PasswordResetService service;

    @BeforeEach
    void setUp() {
        service = new PasswordResetService(
                userRepository, tokenRepository, mailSender,
                "https://hostel.example", "no-reply@hostel.example");
    }

    @Test
    void requestResetStoresOnlyTokenHashAndEmailsSingleUseLink() throws Exception {
        User user = user(7L, "student@example.com");
        when(userRepository.findByEmailIgnoreCase("student@example.com")).thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.<PasswordResetToken>getArgument(0));
        ArgumentCaptor<PasswordResetToken> tokenCaptor = ArgumentCaptor.forClass(PasswordResetToken.class);
        ArgumentCaptor<SimpleMailMessage> messageCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);

        Instant before = Instant.now();
        service.requestReset(" Student@Example.com ");
        Instant after = Instant.now();

        verify(tokenRepository).save(tokenCaptor.capture());
        verify(mailSender).send(messageCaptor.capture());
        PasswordResetToken savedToken = tokenCaptor.getValue();
        String emailBody = messageCaptor.getValue().getText();
        Matcher link = Pattern.compile("https://hostel\\.example/#resetToken=([A-Za-z0-9_-]{43})")
                .matcher(emailBody);
        assertTrue(link.find());
        String rawToken = link.group(1);
        assertEquals(64, savedToken.getTokenHash().length());
        assertNotEquals(rawToken, savedToken.getTokenHash());
        assertEquals(hash(rawToken), savedToken.getTokenHash());
        assertEquals(user, savedToken.getUser());
        assertFalse(savedToken.getExpiresAt().isBefore(before.plusSeconds(15 * 60)));
        assertFalse(savedToken.getExpiresAt().isAfter(after.plusSeconds(15 * 60)));
        assertEquals("no-reply@hostel.example", messageCaptor.getValue().getFrom());
    }

    @Test
    void unknownEmailDoesNotCreateTokenOrSendEmail() {
        when(userRepository.findByEmailIgnoreCase("nobody@example.com")).thenReturn(Optional.empty());

        service.requestReset("nobody@example.com");

        verifyNoInteractions(tokenRepository, mailSender);
    }

    @Test
    void smtpFailureIsReportedInsteadOfReportedAsSuccess() {
        User user = user(8L, "student@example.com");
        when(userRepository.findByEmailIgnoreCase("student@example.com")).thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.<PasswordResetToken>getArgument(0));
        doThrow(new MailSendException("SMTP unavailable")).when(mailSender).send(any(SimpleMailMessage.class));

        assertThrows(PasswordResetService.EmailDeliveryException.class,
                () -> service.requestReset("student@example.com"));
    }

    @Test
    void resetChangesPasswordAndMakesTokenUnusable() throws Exception {
        User user = user(12L, "student@example.com");
        PasswordResetToken token = token(user, "known-secret-token", Instant.now().plusSeconds(60));
        when(tokenRepository.findByTokenHashForUpdate(hash("known-secret-token")))
                .thenReturn(Optional.of(token), Optional.empty());

        assertTrue(service.resetPassword("known-secret-token", "NewStrong1!"));
        assertTrue(new BCryptPasswordEncoder().matches("NewStrong1!", user.getPassword()));
        verify(userRepository).save(user);
        verify(tokenRepository).deleteAllByUserId(user.getId());
        assertFalse(service.resetPassword("known-secret-token", "NewStrong1!"));
    }

    @Test
    void expiredTokenIsRejectedAndRemoved() throws Exception {
        PasswordResetToken token = token(user(15L, "student@example.com"),
                "expired-token", Instant.now().minusSeconds(1));
        when(tokenRepository.findByTokenHashForUpdate(hash("expired-token"))).thenReturn(Optional.of(token));

        assertFalse(service.isTokenValid("expired-token"));

        verify(tokenRepository).delete(token);
    }

    @Test
    void resetRejectsPasswordsThatDoNotMeetStrengthPolicy() throws Exception {
        PasswordResetToken token = token(user(18L, "student@example.com"),
                "valid-token", Instant.now().plusSeconds(60));
        when(tokenRepository.findByTokenHashForUpdate(hash("valid-token"))).thenReturn(Optional.of(token));

        assertThrows(IllegalArgumentException.class,
                () -> service.resetPassword("valid-token", "weakpass"));

        verify(userRepository, never()).save(any(User.class));
        verify(tokenRepository, never()).deleteAllByUserId(any(Long.class));
    }

    private User user(Long id, String email) {
        User user = new User();
        user.setId(id);
        user.setEmail(email);
        return user;
    }

    private PasswordResetToken token(User user, String rawToken, Instant expiresAt) throws Exception {
        PasswordResetToken token = new PasswordResetToken();
        token.setUser(user);
        token.setTokenHash(hash(rawToken));
        token.setExpiresAt(expiresAt);
        return token;
    }

    private String hash(String rawToken) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(rawToken.getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(digest);
    }
}
