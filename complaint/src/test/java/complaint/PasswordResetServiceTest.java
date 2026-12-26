package complaint;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import static org.hamcrest.Matchers.containsString;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordResetTokenRepository tokenRepository;

    private MockRestServiceServer resendServer;
    private PasswordResetService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder clientBuilder = RestClient.builder();
        resendServer = MockRestServiceServer.bindTo(clientBuilder).build();
        service = new PasswordResetService(
                userRepository, tokenRepository, clientBuilder, "re_test_api_key",
                "https://hostel.example", "no-reply@hostel.example");
    }

    @Test
    void requestResetStoresOnlyTokenHashAndEmailsSingleUseLink() throws Exception {
        User user = user(7L, "student@example.com");
        when(userRepository.findByEmailIgnoreCase("student@example.com")).thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.<PasswordResetToken>getArgument(0));
        ArgumentCaptor<PasswordResetToken> tokenCaptor = ArgumentCaptor.forClass(PasswordResetToken.class);
        AtomicReference<String> sentBody = new AtomicReference<>();
        resendServer.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer re_test_api_key"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.from").value("no-reply@hostel.example"))
                .andExpect(jsonPath("$.to[0]").value("student@example.com"))
                .andExpect(jsonPath("$.subject").value("Reset your Hostel Complaint Tracker password"))
                .andExpect(jsonPath("$.text", containsString("https://hostel.example/#resetToken=")))
                .andExpect(request -> sentBody.set(
                        ((MockClientHttpRequest) request).getBodyAsString(StandardCharsets.UTF_8)))
                .andRespond(withSuccess("{\"id\":\"email-id\"}", MediaType.APPLICATION_JSON));

        Instant before = Instant.now();
        service.requestReset(" Student@Example.com ");
        Instant after = Instant.now();

        verify(tokenRepository).save(tokenCaptor.capture());
        resendServer.verify();
        PasswordResetToken savedToken = tokenCaptor.getValue();
        Matcher link = Pattern.compile(
                "https://hostel\\.example/#resetToken=([A-Za-z0-9_-]{43})").matcher(sentBody.get());
        assertTrue(link.find());
        String rawToken = link.group(1);
        assertEquals(64, savedToken.getTokenHash().length());
        assertNotEquals(rawToken, savedToken.getTokenHash());
        assertEquals(hash(rawToken), savedToken.getTokenHash());
        assertEquals(user, savedToken.getUser());
        assertFalse(savedToken.getExpiresAt().isBefore(before.plusSeconds(15 * 60)));
        assertFalse(savedToken.getExpiresAt().isAfter(after.plusSeconds(15 * 60)));
    }

    @Test
    void unknownEmailDoesNotCreateTokenOrSendEmail() {
        when(userRepository.findByEmailIgnoreCase("nobody@example.com")).thenReturn(Optional.empty());

        service.requestReset("nobody@example.com");

        verifyNoInteractions(tokenRepository);
        resendServer.verify();
    }

    @Test
    void resendFailureIsReportedInsteadOfReportedAsSuccess() {
        User user = user(8L, "student@example.com");
        when(userRepository.findByEmailIgnoreCase("student@example.com")).thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.<PasswordResetToken>getArgument(0));
        resendServer.expect(requestTo("https://api.resend.com/emails"))
                .andRespond(withServerError());

        assertThrows(PasswordResetService.EmailDeliveryException.class,
                () -> service.requestReset("student@example.com"));
        resendServer.verify();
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
