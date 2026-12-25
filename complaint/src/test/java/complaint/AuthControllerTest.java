package complaint;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AuthControllerTest {

    @Test
    void loginReturnsUserRole() {
        UserRepository userRepository = mock(UserRepository.class);
        User admin = new User();
        admin.setId(7L);
        admin.setName("Admin");
        admin.setEmail("admin@example.com");
        admin.setRole("ADMIN");
        admin.setPassword(new BCryptPasswordEncoder().encode("secret"));
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(admin));

        AuthController controller = new AuthController(userRepository);
        ResponseEntity<?> response = controller.login(
                Map.of("identifier", "admin@example.com", "password", "secret"));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("ADMIN", ((Map<?, ?>) response.getBody()).get("role"));
    }
}
