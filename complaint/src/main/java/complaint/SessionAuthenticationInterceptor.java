package complaint;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;

@Component
public class SessionAuthenticationInterceptor implements HandlerInterceptor {

    public static final String AUTHENTICATED_USER = "authenticatedUser";

    private final UserRepository userRepository;

    public SessionAuthenticationInterceptor(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        HttpSession session = request.getSession(false);
        Object sessionUserId = session == null ? null : session.getAttribute(AuthController.SESSION_USER_ID);
        if (!(sessionUserId instanceof Long userId)) {
            reject(response, HttpServletResponse.SC_UNAUTHORIZED, "Your session has expired. Please log in again.");
            return false;
        }

        User user = userRepository.findById(userId).orElse(null);
        if (user == null || !"ACTIVE".equalsIgnoreCase(user.getAccountStatus())) {
            session.invalidate();
            reject(response, HttpServletResponse.SC_UNAUTHORIZED, "Your session has expired. Please log in again.");
            return false;
        }

        String path = request.getRequestURI().substring(request.getContextPath().length());
        boolean adminOnly = path.equals("/api/complaints/admin")
                || "DELETE".equalsIgnoreCase(request.getMethod())
                || "PUT".equalsIgnoreCase(request.getMethod());
        if (adminOnly && !user.isAdmin()) {
            reject(response, HttpServletResponse.SC_FORBIDDEN, "Only an admin can do this.");
            return false;
        }

        request.setAttribute(AUTHENTICATED_USER, user);
        return true;
    }

    private void reject(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}
