package com.nexuspay.sourcepsp.core;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Decides test mode for each request (PoC guide, rule 2). In source-psp the mode comes from the
 * sender, never from a header the browser sends: until sign-in exists, from the
 * {@code source-psp.test-mode} setting (on in the demo profile). Any incoming X-Test-Mode is ignored.
 * The decided value is echoed in the response header and put in the logs as {@code test_mode}.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class TestModeFilter extends OncePerRequestFilter {

    private final boolean testSender;

    public TestModeFilter(@Value("${source-psp.test-mode:false}") boolean testSender) {
        this.testSender = testSender;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        boolean on = testSender;
        res.setHeader(TestMode.HEADER, String.valueOf(on));
        MDC.put("test_mode", String.valueOf(on));
        try {
            ScopedValue.where(TestMode.CURRENT, on).call(() -> {
                chain.doFilter(req, res);
                return null;
            });
        } catch (IOException | ServletException | RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new ServletException(e);
        } finally {
            MDC.remove("test_mode");
        }
    }
}
