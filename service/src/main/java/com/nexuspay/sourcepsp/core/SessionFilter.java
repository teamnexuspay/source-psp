package com.nexuspay.sourcepsp.core;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import java.util.Optional;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Binds each /api request to its session's {@link Mode}. Mode headers a browser sends are ignored: only the sign-in
 * decides. Without a session, /api answers 401 (except /api/session, /api/me and the /api/nexus wiring check). Mock responses carry
 * {@code X-Test-Mode: true}, demo ones {@code X-Demo-Mode: true}.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class SessionFilter extends OncePerRequestFilter {

    private final Sessions sessions;

    public SessionFilter(Sessions sessions) {
        this.sessions = sessions;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    static Optional<String> token(HttpServletRequest req) {
        return req.getCookies() == null ? Optional.empty() : Arrays.stream(req.getCookies())
                .filter(c -> Sessions.COOKIE.equals(c.getName())).map(Cookie::getValue).findFirst();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        Optional<Sessions.Session> session = token(req).flatMap(sessions::find);
        String path = req.getRequestURI();
        if (session.isEmpty()) {
            if (path.equals("/api/session") || path.equals("/api/me") || path.startsWith("/api/nexus/")) {
                chain.doFilter(req, res);
                return;
            }
            res.setStatus(401);
            res.setContentType("application/json");
            res.getWriter().write("{\"reasonCode\":\"SIGN_IN_REQUIRED\",\"description\":\"Sign in first\"}");
            return;
        }
        Mode mode = session.get().mode();
        if (mode == Mode.MOCK) {
            res.setHeader(Mode.TEST_HEADER, "true");
        } else if (mode == Mode.DEMO) {
            res.setHeader(Mode.DEMO_HEADER, "true");
        }
        MDC.put("mode", mode.name());
        try {
            ScopedValue.where(Mode.CURRENT, mode).call(() -> {
                chain.doFilter(req, res);
                return null;
            });
        } catch (IOException | ServletException | RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new ServletException(e);
        } finally {
            MDC.remove("mode");
        }
    }
}
