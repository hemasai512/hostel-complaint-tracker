package complaint;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthControllerTest {

    private MockHttpServletRequest authenticatedRequest(Long userId) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        session.setAttribute(AuthController.SESSION_USER_ID, userId);
        request.setSession(session);
        return request;
    }

    private MockMvc mockMvc(UserRepository userRepository) {
        return MockMvcBuilders.standaloneSetup(new AuthController(userRepository))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void loginReturnsUserRole() {
        UserRepository userRepository = mock(UserRepository.class);
        User admin = new User();
        admin.setId(7L);
        admin.setName("Admin");
        admin.setEmail("admin@hostel.com");
        admin.setMobile("9876543210");
        admin.setRole("ADMIN");
        admin.setPassword(new BCryptPasswordEncoder().encode("secret"));
        when(userRepository.findByEmail("admin@hostel.com")).thenReturn(Optional.of(admin));

        AuthController controller = new AuthController(userRepository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        ResponseEntity<?> response = controller.login(
                Map.of("identifier", "admin@hostel.com", "password", "secret"), request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(7L, request.getSession(false).getAttribute(AuthController.SESSION_USER_ID));
        Map<?, ?> profile = (Map<?, ?>) response.getBody();
        assertEquals("ADMIN", profile.get("role"));
        assertEquals("admin@hostel.com", profile.get("email"));
        assertEquals("9876543210", profile.get("mobile"));
        assertEquals("ACTIVE", profile.get("accountStatus"));
    }

    @Test
    void loginDoesNotGrantAdminRoleToOtherAdminFlaggedAccounts() {
        UserRepository userRepository = mock(UserRepository.class);
        User user = new User();
        user.setId(8L);
        user.setName("Other Admin");
        user.setEmail("someone@example.com");
        user.setRole("ADMIN");
        user.setPassword(new BCryptPasswordEncoder().encode("secret"));
        when(userRepository.findByEmail("someone@example.com")).thenReturn(Optional.of(user));

        AuthController controller = new AuthController(userRepository);
        ResponseEntity<?> response = controller.login(
                Map.of("identifier", "someone@example.com", "password", "secret"),
                new MockHttpServletRequest());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("STUDENT", ((Map<?, ?>) response.getBody()).get("role"));
    }

    @Test
    void updateProfileRequiresCurrentPassword() {
        UserRepository userRepository = mock(UserRepository.class);
        User user = new User();
        user.setId(7L);
        user.setPassword(new BCryptPasswordEncoder().encode("secret"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));

        AuthController controller = new AuthController(userRepository);
        ResponseEntity<?> response = controller.updateProfile(7L, Map.of(
                "currentPassword", "wrong",
                "name", "Updated Resident",
                "email", "resident@example.com",
                "mobile", "9876543210"), authenticatedRequest(7L));

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        verify(userRepository, never()).save(user);
    }

    @Test
    void updateProfileSavesChangesWithoutReturningPassword() {
        UserRepository userRepository = mock(UserRepository.class);
        User user = new User();
        user.setId(7L);
        user.setName("Resident");
        user.setEmail("resident@example.com");
        user.setMobile("9876543210");
        user.setPassword(new BCryptPasswordEncoder().encode("secret"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.findByEmail("updated@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByMobile("1234567890")).thenReturn(Optional.empty());
        when(userRepository.save(user)).thenReturn(user);

        AuthController controller = new AuthController(userRepository);
        ResponseEntity<?> response = controller.updateProfile(7L, Map.of(
                "currentPassword", "secret",
                "name", "Updated Resident",
                "email", "updated@example.com",
                "mobile", "1234567890"), authenticatedRequest(7L));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        Map<?, ?> profile = (Map<?, ?>) response.getBody();
        assertEquals("Updated Resident", profile.get("name"));
        assertEquals("updated@example.com", profile.get("email"));
        assertEquals("1234567890", profile.get("mobile"));
        assertFalse(profile.containsKey("password"));
        verify(userRepository).save(user);
    }

    @Test
    void updateProfileRejectsEmailUsedByAnotherUser() {
        UserRepository userRepository = mock(UserRepository.class);
        User user = new User();
        user.setId(7L);
        user.setPassword(new BCryptPasswordEncoder().encode("secret"));
        User otherUser = new User();
        otherUser.setId(8L);
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.findByEmail("taken@example.com")).thenReturn(Optional.of(otherUser));

        AuthController controller = new AuthController(userRepository);
        ResponseEntity<?> response = controller.updateProfile(7L, Map.of(
                "currentPassword", "secret",
                "name", "Updated Resident",
                "email", "taken@example.com",
                "mobile", "1234567890"), authenticatedRequest(7L));

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        verify(userRepository, never()).save(user);
    }

    @Test
    void signupRequiresEmailAndPhoneNumber() throws Exception {
        UserRepository userRepository = mock(UserRepository.class);
        MockMvc mockMvc = mockMvc(userRepository);

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Resident","mobile":"9876543210","password":"secret1","confirmPassword":"secret1"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.email").value("Email address is required."));

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Resident","email":"resident@example.com","password":"secret1","confirmPassword":"secret1"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mobile").value("Phone number is required."));

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void signupRejectsInvalidEmailAndPhoneNumber() throws Exception {
        UserRepository userRepository = mock(UserRepository.class);
        MockMvc mockMvc = mockMvc(userRepository);

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Resident","email":"not-an-email","mobile":"9876543210","password":"secret1","confirmPassword":"secret1"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.email").value("Enter a valid email address."));

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Resident","email":"resident@example.com","mobile":"1234567890","password":"secret1","confirmPassword":"secret1"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mobile").value("Enter a valid 10-digit Indian mobile number."));
    }

    @Test
    void signupStoresRequiredContactsAndHashesPassword() throws Exception {
        UserRepository userRepository = mock(UserRepository.class);
        when(userRepository.findByEmail("resident@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByMobile("9876543210")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        MockMvc mockMvc = mockMvc(userRepository);

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Resident","email":"resident@example.com","mobile":"9876543210","password":"secret1","confirmPassword":"secret1"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Account created. Please log in."));

        var savedUser = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(savedUser.capture());
        assertEquals("Resident", savedUser.getValue().getName());
        assertEquals("resident@example.com", savedUser.getValue().getEmail());
        assertEquals("9876543210", savedUser.getValue().getMobile());
        assertEquals("STUDENT", savedUser.getValue().getRole());
        assertEquals("ACTIVE", savedUser.getValue().getAccountStatus());
        assertTrue(new BCryptPasswordEncoder().matches("secret1", savedUser.getValue().getPassword()));
    }

    @Test
    void signupRejectsMismatchedPasswordConfirmation() throws Exception {
        UserRepository userRepository = mock(UserRepository.class);
        MockMvc mockMvc = mockMvc(userRepository);

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Resident","email":"resident@example.com","mobile":"9876543210","password":"secret1","confirmPassword":"different"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Passwords do not match."));

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void signupRejectsDuplicateEmailAndPhone() throws Exception {
        UserRepository userRepository = mock(UserRepository.class);
        User existingUser = new User();
        existingUser.setId(8L);
        when(userRepository.findByEmail("resident@example.com")).thenReturn(Optional.of(existingUser));
        when(userRepository.findByMobile("9876543210")).thenReturn(Optional.of(existingUser));
        MockMvc mockMvc = mockMvc(userRepository);
        String body = """
                {"name":"Resident","email":"resident@example.com","mobile":"9876543210","password":"secret1","confirmPassword":"secret1"}
                """;

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This email is already registered."));

        when(userRepository.findByEmail("resident@example.com")).thenReturn(Optional.empty());
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This mobile number is already registered."));

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void loginReturnsResidentEmailAndPhoneFromAccount() {
        UserRepository userRepository = mock(UserRepository.class);
        User resident = new User();
        resident.setId(12L);
        resident.setName("Resident");
        resident.setEmail("resident@example.com");
        resident.setMobile("9876543210");
        resident.setPassword(new BCryptPasswordEncoder().encode("secret1"));
        when(userRepository.findByEmail("resident@example.com")).thenReturn(Optional.of(resident));
        User otherResident = new User();
        otherResident.setId(13L);
        otherResident.setName("Other Resident");
        otherResident.setEmail("other@example.com");
        otherResident.setMobile("9123456789");
        otherResident.setPassword(new BCryptPasswordEncoder().encode("secret2"));
        when(userRepository.findByEmail("other@example.com")).thenReturn(Optional.of(otherResident));

        AuthController controller = new AuthController(userRepository);
        ResponseEntity<?> response = controller.login(
                Map.of("identifier", "resident@example.com", "password", "secret1"),
                new MockHttpServletRequest());
        ResponseEntity<?> otherResponse = controller.login(
                Map.of("identifier", "other@example.com", "password", "secret2"),
                new MockHttpServletRequest());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        Map<?, ?> profile = (Map<?, ?>) response.getBody();
        assertEquals("resident@example.com", profile.get("email"));
        assertEquals("9876543210", profile.get("mobile"));
        assertEquals(HttpStatus.OK, otherResponse.getStatusCode());
        Map<?, ?> otherProfile = (Map<?, ?>) otherResponse.getBody();
        assertEquals("other@example.com", otherProfile.get("email"));
        assertEquals("9123456789", otherProfile.get("mobile"));
        assertEquals("ACTIVE", otherProfile.get("accountStatus"));
    }
}
