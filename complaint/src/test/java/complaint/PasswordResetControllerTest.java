package complaint;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class PasswordResetControllerTest {

    @Test
    void forgotRequestReturnsGenericAcknowledgement() {
        PasswordResetService service = mock(PasswordResetService.class);
        PasswordResetController controller = new PasswordResetController(service);

        ResponseEntity<Map<String, String>> response =
                controller.requestReset(new PasswordResetController.ForgotRequest("nobody@example.com"));

        assertEquals(HttpStatus.ACCEPTED, response.getStatusCode());
        assertEquals("If an account exists for that email, a password reset link has been sent.",
                response.getBody().get("message"));
        verify(service).requestReset("nobody@example.com");
    }

    @Test
    void forgotRequestReportsMailDeliveryFailure() {
        PasswordResetService service = mock(PasswordResetService.class);
        doThrow(new PasswordResetService.EmailDeliveryException())
                .when(service).requestReset(anyString());
        PasswordResetController controller = new PasswordResetController(service);

        ResponseEntity<Map<String, String>> response =
                controller.requestReset(new PasswordResetController.ForgotRequest("student@example.com"));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        assertEquals("We could not send a reset email right now. Please try again later.",
                response.getBody().get("message"));
    }
}
