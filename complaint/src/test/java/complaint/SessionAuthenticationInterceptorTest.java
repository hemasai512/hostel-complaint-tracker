package complaint;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

class SessionAuthenticationInterceptorTest {

    @Test
    void rejectsRequestsWithoutAnAuthenticatedSession() throws Exception {
        SessionAuthenticationInterceptor interceptor =
                new SessionAuthenticationInterceptor(mock(UserRepository.class));
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRequestURI("/api/complaints");
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertFalse(interceptor.preHandle(request, response, new Object()));
        assertTrue(response.getStatus() == UNAUTHORIZED.value());
    }

    @Test
    void preventsResidentsFromCallingAdminComplaintOperations() throws Exception {
        UserRepository repository = mock(UserRepository.class);
        User resident = new User();
        resident.setId(4L);
        when(repository.findById(4L)).thenReturn(Optional.of(resident));
        SessionAuthenticationInterceptor interceptor = new SessionAuthenticationInterceptor(repository);
        MockHttpServletRequest request = authenticatedRequest(4L, "/api/complaints/9/resolve", "PUT");
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertFalse(interceptor.preHandle(request, response, new Object()));
        assertTrue(response.getStatus() == FORBIDDEN.value());
    }

    @Test
    void attachesTheAuthenticatedUserForComplaintControllers() throws Exception {
        UserRepository repository = mock(UserRepository.class);
        User resident = new User();
        resident.setId(4L);
        when(repository.findById(4L)).thenReturn(Optional.of(resident));
        SessionAuthenticationInterceptor interceptor = new SessionAuthenticationInterceptor(repository);
        MockHttpServletRequest request = authenticatedRequest(4L, "/api/complaints/9/tracking", "GET");
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertTrue(interceptor.preHandle(request, response, new Object()));
        assertSame(resident, request.getAttribute(SessionAuthenticationInterceptor.AUTHENTICATED_USER));
    }

    private MockHttpServletRequest authenticatedRequest(Long userId, String path, String method) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        session.setAttribute(AuthController.SESSION_USER_ID, userId);
        request.setSession(session);
        request.setRequestURI(path);
        request.setMethod(method);
        return request;
    }
}
