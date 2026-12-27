package complaint;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegistrationRequest(
        @NotBlank(message = "Full name is required.")
        String name,
        @NotBlank(message = "Email address is required.")
        @Email(message = "Enter a valid email address.")
        String email,
        @NotBlank(message = "Phone number is required.")
        @Pattern(regexp = "^[6-9][0-9]{9}$", message = "Enter a valid 10-digit Indian mobile number.")
        String mobile,
        @NotBlank(message = "Password is required.")
        @Size(min = 6, message = "Password must be at least 6 characters.")
        String password,
        @NotBlank(message = "Confirm password is required.")
        String confirmPassword
) {}
