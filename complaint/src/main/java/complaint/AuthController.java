package complaint;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(
        origins = {"http://localhost:5173", "http://localhost:3000", "${FRONTEND_URL:http://localhost:5173}"},
        allowCredentials = "true")
public class AuthController {

    public static final String SESSION_USER_ID = "authenticatedUserId";

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public AuthController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    private String clean(String s) {
        if (s == null) return null;
        s = s.trim();
        return s.isEmpty() ? null : s;
    }

    private ResponseEntity<?> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    private Map<String, Object> profileFor(User user) {
        Map<String, Object> profile = new HashMap<>();
        profile.put("id", user.getId());
        profile.put("name", user.getName());
        profile.put("role", user.isAdmin() ? "ADMIN" : "STUDENT");
        profile.put("email", user.getEmail());
        profile.put("mobile", user.getMobile());
        profile.put("accountStatus", user.getAccountStatus());
        return profile;
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signup(@Valid @RequestBody RegistrationRequest request) {
        String name = clean(request.name());
        String email = clean(request.email());
        String mobile = clean(request.mobile());
        String password = request.password();

        if (!password.equals(request.confirmPassword())) {
            return badRequest("Passwords do not match.");
        }
        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "This email is already registered."));
        }
        if (userRepository.findByMobile(mobile).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "This mobile number is already registered."));
        }

        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setMobile(mobile);
        user.setPassword(encoder.encode(password));
        userRepository.save(user);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("message", "Account created. Please log in."));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body, HttpServletRequest request) {
        String identifier = clean(body.get("identifier"));
        String password = body.get("password");

        if (identifier == null || password == null) {
            return badRequest("Enter your email or mobile number and password.");
        }

        Optional<User> found = identifier.contains("@")
                ? userRepository.findByEmail(identifier)
                : userRepository.findByMobile(identifier);

        if (found.isEmpty() || !encoder.matches(password, found.get().getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Wrong email, mobile number or password."));
        }

        User user = found.get();
        HttpSession session = request.getSession(true);
        request.changeSessionId();
        session.setAttribute(SESSION_USER_ID, user.getId());
        return ResponseEntity.ok(profileFor(user));
    }

    @GetMapping("/session")
    public ResponseEntity<?> currentSession(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Your session has expired. Please log in again."));
        }

        Object userId = session.getAttribute(SESSION_USER_ID);
        if (!(userId instanceof Long id)) {
            session.invalidate();
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Your session has expired. Please log in again."));
        }

        Optional<User> found = userRepository.findById(id);
        if (found.isEmpty() || !"ACTIVE".equalsIgnoreCase(found.get().getAccountStatus())) {
            session.invalidate();
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Your session has expired. Please log in again."));
        }
        return ResponseEntity.ok(profileFor(found.get()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/profile")
    public ResponseEntity<?> updateProfile(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request) {
        if (body == null) {
            return badRequest("Profile data is required.");
        }

        HttpSession session = request.getSession(false);
        if (session == null || !id.equals(session.getAttribute(SESSION_USER_ID))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Your session has expired. Please log in again."));
        }

        Optional<User> found = userRepository.findById(id);
        if (found.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Account not found."));
        }

        User user = found.get();
        String currentPassword = body.get("currentPassword");
        if (currentPassword == null || currentPassword.isBlank()
                || !encoder.matches(currentPassword, user.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Current password is incorrect."));
        }

        String name = clean(body.get("name"));
        String email = clean(body.get("email"));
        String mobile = clean(body.get("mobile"));

        if (name == null) {
            return badRequest("Name is required.");
        }
        if (email == null) {
            return badRequest("Email address is required.");
        }
        if (mobile == null) {
            return badRequest("Phone number is required.");
        }
        if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            return badRequest("Enter a valid email.");
        }
        if (!mobile.matches("^[0-9]{10}$")) {
            return badRequest("Mobile number must be 10 digits.");
        }
        if (userRepository.findByEmail(email)
                .filter(existing -> !existing.getId().equals(user.getId())).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "This email is already registered."));
        }
        if (userRepository.findByMobile(mobile)
                .filter(existing -> !existing.getId().equals(user.getId())).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "This mobile number is already registered."));
        }

        user.setName(name);
        user.setEmail(email);
        user.setMobile(mobile);
        return ResponseEntity.ok(profileFor(userRepository.save(user)));
    }

}