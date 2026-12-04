package com.vvfoods.web;

import com.vvfoods.config.Current;
import com.vvfoods.model.User;
import com.vvfoods.service.AuthService;
import com.vvfoods.service.EventHub;
import com.vvfoods.service.PasswordResetService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {
    private final AuthService auth; private final Current current; private final EventHub events; private final PasswordResetService resets;
    public AuthController(AuthService auth, Current current, EventHub events, PasswordResetService resets) {
        this.auth = auth; this.current = current; this.events = events; this.resets = resets;
    }

    @GetMapping("/health") public Map<String, String> health() { return Map.of("status", "ok"); }

    @PostMapping("/auth/register") public Dto.AuthRes register(@Valid @RequestBody Dto.RegisterReq r) { return auth.register(r); }
    @PostMapping("/auth/login") public Dto.AuthRes login(@Valid @RequestBody Dto.LoginReq r) { return auth.login(r); }

    /** Forgot password step 1: always answers with the same message, whether or not the account exists. */
    @PostMapping("/auth/forgot")
    public Dto.Message forgot(@Valid @RequestBody Dto.ForgotReq r, HttpServletRequest req) { return new Dto.Message(resets.request(r.identifier, req.getRemoteAddr())); }
    /** Forgot password step 2: code + new password. Signs the account out on every device. */
    @PostMapping("/auth/reset")
    public Dto.Message reset(@Valid @RequestBody Dto.ResetReq r) {
        resets.reset(r.identifier, r.code, r.newPassword);
        return new Dto.Message("Your password has been reset. Please sign in with your new password.");
    }

    @GetMapping("/me") public User me() { return current.user(); }
    @PatchMapping("/me") public User updateMe(@RequestBody Dto.ProfilePatch p) { return auth.updateProfile(current.user(), p); }
    /** Returns a new token: the change signs out every other session. */
    @PostMapping("/me/password") public Dto.AuthRes password(@Valid @RequestBody Dto.PasswordChange p) { return auth.changePassword(current.user(), p); }

    /** Server-Sent Events stream for live order updates. Auth via ?access_token=. */
    @GetMapping(value = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events() { return events.connect(current.user()); }
}
