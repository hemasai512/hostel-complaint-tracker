package complaint;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class PasswordResetIntegrationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordResetTokenRepository tokenRepository;

    @Autowired
    private PasswordResetService passwordResetService;

    @Autowired
    private AuthController authController;

    @Test
    void resetPersistsPasswordAndExistingLoginAcceptsIt() throws Exception {
        String email = "reset-" + UUID.randomUUID() + "@example.com";
        String rawToken = UUID.randomUUID().toString();
        String tokenHash = hash(rawToken);
        User user = new User();
        user.setName("Password Reset Test");
        user.setEmail(email);
        user.setPassword(new BCryptPasswordEncoder().encode("OldPassword1!"));
        user = userRepository.saveAndFlush(user);

        PasswordResetToken token = new PasswordResetToken();
        token.setUser(user);
        token.setTokenHash(tokenHash);
        token.setExpiresAt(Instant.now().plusSeconds(900));
        tokenRepository.saveAndFlush(token);

        assertTrue(passwordResetService.resetPassword(rawToken, "NewPassword2!"));
        ResponseEntity<?> loginResponse = authController.login(Map.of(
                "identifier", email,
                "password", "NewPassword2!"));

        assertEquals(HttpStatus.OK, loginResponse.getStatusCode());
        assertTrue(tokenRepository.findByTokenHash(tokenHash).isEmpty());
        assertFalse(new BCryptPasswordEncoder().matches("OldPassword1!", user.getPassword()));
    }

    private String hash(String rawToken) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(rawToken.getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(digest);
    }
}
