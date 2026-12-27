package complaint;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.filter.CorsFilter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

class WebConfigCorsTest {

    @Test
    void allowsConfiguredFrontendOriginWithCredentials() throws Exception {
        CorsFilter filter = new WebConfig(mock(SessionAuthenticationInterceptor.class), "https://app.example")
                .apiCorsFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/auth/session");
        request.addHeader(HttpHeaders.ORIGIN, "https://app.example");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertEquals("https://app.example", response.getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
        assertEquals("true", response.getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS));
        verify(chain).doFilter(request, response);
    }

    @Test
    void allowsLocalVitePreflightRequests() throws Exception {
        CorsFilter filter = new WebConfig(mock(SessionAuthenticationInterceptor.class), "https://app.example")
                .apiCorsFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", "/api/auth/login");
        request.addHeader(HttpHeaders.ORIGIN, "http://localhost:5174");
        request.addHeader(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST");
        request.addHeader(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertEquals("http://localhost:5174", response.getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
        assertTrue(response.getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS).contains("POST"));
        verify(chain, never()).doFilter(any(), any());
    }

    @Test
    void rejectsUnconfiguredProductionOrigins() throws Exception {
        CorsFilter filter = new WebConfig(mock(SessionAuthenticationInterceptor.class), "https://app.example")
                .apiCorsFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/auth/session");
        request.addHeader(HttpHeaders.ORIGIN, "https://other.example");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertEquals(403, response.getStatus());
        verify(chain, never()).doFilter(any(), any());
    }
}
