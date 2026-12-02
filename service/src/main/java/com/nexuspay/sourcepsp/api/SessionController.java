package com.nexuspay.sourcepsp.api;

import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.core.Sessions;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Arrays;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Sign-in and sign-out. The session decides the mode of every later call (see {@link Mode}). */
@RestController
@RequestMapping("/api/session")
@Tag(name = "1. Session")
public class SessionController {

    public record SignIn(String username, String password) { }

    private final Sessions sessions;

    public SessionController(Sessions sessions) {
        this.sessions = sessions;
    }

    @Operation(summary = "Sign in", description = "test/test: mock (sample data, nothing sent). demo/demo: demo (real calls to "
            + "source-ips-operator marked X-Demo-Mode). Users in source-psp.live-users: live. Sets the PSP_SESSION cookie.")
    @PostMapping
    public ResponseEntity<Map<String, String>> signIn(@RequestBody SignIn body) {
        String token = sessions.signIn(body.username(), body.password())
                .orElseThrow(() -> new ApiException(401, "INVALID_CREDENTIALS", "Invalid username or password"));
        Mode mode = sessions.find(token).orElseThrow().mode();
        ResponseCookie cookie = ResponseCookie.from(Sessions.COOKIE, token).httpOnly(true).sameSite("Lax").path("/").build();
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(Map.of("user", body.username().trim(), "mode", mode.name()));
    }

    @Operation(summary = "Sign out")
    @DeleteMapping
    public ResponseEntity<Void> signOut(HttpServletRequest req) {
        if (req.getCookies() != null) {
            Arrays.stream(req.getCookies()).filter(c -> Sessions.COOKIE.equals(c.getName())).forEach(c -> sessions.signOut(c.getValue()));
        }
        ResponseCookie gone = ResponseCookie.from(Sessions.COOKIE, "").path("/").maxAge(0).build();
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, gone.toString()).build();
    }
}
