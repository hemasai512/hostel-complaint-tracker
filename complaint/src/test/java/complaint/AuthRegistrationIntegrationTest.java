package complaint;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AuthRegistrationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Test
    void unauthenticatedSessionResponseIncludesLocalCorsHeaders() throws Exception {
        mockMvc.perform(get("/api/auth/session")
                        .header("Origin", "http://localhost:5173"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }

    @Test
    void registeredContactsPersistAndReturnOnLogin() throws Exception {
        mockMvc.perform(get("/api/auth/session"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/complaints"))
                .andExpect(status().isUnauthorized());

        String email = "resident-" + UUID.randomUUID() + "@example.test";
        String mobile;
        do {
            mobile = "9" + String.format("%09d", ThreadLocalRandom.current().nextInt(1_000_000_000));
        } while (userRepository.findByMobile(mobile).isPresent());
        String password = "secret1";

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Integration Resident",
                                "email", email,
                                "mobile", mobile,
                                "password", password,
                                "confirmPassword", password))))
                .andExpect(status().isCreated());

        User savedUser = userRepository.findByEmail(email).orElseThrow();
        assertEquals(mobile, savedUser.getMobile());
        assertEquals("ACTIVE", savedUser.getAccountStatus());
        assertNotEquals(password, savedUser.getPassword());
        assertTrue(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder()
                .matches(password, savedUser.getPassword()));

        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", email,
                                "password", password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.mobile").value(mobile))
                .andExpect(jsonPath("$.accountStatus").value("ACTIVE"))
                .andReturn();

        MockHttpSession session = (MockHttpSession) loginResult.getRequest().getSession(false);
        mockMvc.perform(get("/api/auth/session").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.mobile").value(mobile));
        mockMvc.perform(get("/api/complaints").session(session))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/complaints/1/resolve")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"adminId\":1,\"remarks\":\"unauthorized\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/auth/logout").session(session))
                .andExpect(status().isNoContent());
        assertTrue(session.isInvalid());
    }
}
