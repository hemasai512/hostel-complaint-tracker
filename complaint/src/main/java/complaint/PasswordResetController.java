package complaint;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/password")
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:3000", "${FRONTEND_URL:http://localhost:5173}"})
public class PasswordResetController {

    private static final String INVALID_TOKEN_MESSAGE = "This reset link is invalid or has expired.";
    private final PasswordResetService passwordResetService;

    public PasswordResetController(PasswordResetService passwordResetService) {
        this.passwordResetService = passwordResetService;
    }

    @PostMapping("/forgot")
    public ResponseEntity<Map<String, String>> requestReset(@Valid @RequestBody ForgotRequest request) {
        try {
            passwordResetService.requestReset(request.email());
            return ResponseEntity.accepted().body(Map.of(
                    "message", "If an account exists for that email, a password reset link has been sent."));
        } catch (PasswordResetService.EmailDeliveryException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                    "message", "We could not send a reset email right now. Please try again later."));
        }
    }

    @PostMapping("/validate")
    public ResponseEntity<Map<String, Object>> validateToken(@Valid @RequestBody TokenRequest request) {
        if (!passwordResetService.isTokenValid(request.token())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "valid", false,
                    "message", INVALID_TOKEN_MESSAGE));
        }
        return ResponseEntity.ok(Map.of("valid", true));
    }

    @PostMapping("/reset")
    public ResponseEntity<Map<String, String>> resetPassword(@Valid @RequestBody ResetRequest request) {
        try {
            if (!passwordResetService.resetPassword(request.token(), request.newPassword())) {
                return ResponseEntity.badRequest().body(Map.of("message", INVALID_TOKEN_MESSAGE));
            }
            return ResponseEntity.ok(Map.of("message", "Password reset successful."));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    public record ForgotRequest(@NotBlank @Email String email) { }

    public record TokenRequest(@NotBlank String token) { }

    public record ResetRequest(@NotBlank String token, @NotBlank String newPassword) { }
}
