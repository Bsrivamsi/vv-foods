package com.vvfoods.web;

import com.vvfoods.config.Current;
import com.vvfoods.model.User;
import com.vvfoods.service.AuthService;
import com.vvfoods.service.EventHub;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {
    private final AuthService auth; private final Current current; private final EventHub events;
    public AuthController(AuthService auth, Current current, EventHub events) { this.auth = auth; this.current = current; this.events = events; }

    @GetMapping("/health") public Map<String, String> health() { return Map.of("status", "ok"); }

    @PostMapping("/auth/register") public Dto.AuthRes register(@Valid @RequestBody Dto.RegisterReq r) { return auth.register(r); }
    @PostMapping("/auth/login") public Dto.AuthRes login(@Valid @RequestBody Dto.LoginReq r) { return auth.login(r); }

    @GetMapping("/me") public User me() { return current.user(); }
    @PatchMapping("/me") public User updateMe(@RequestBody Dto.ProfilePatch p) { return auth.updateProfile(current.user(), p); }
    @PostMapping("/me/password") public void password(@Valid @RequestBody Dto.PasswordChange p) { auth.changePassword(current.user(), p); }

    /** Server-Sent Events stream for live order updates. Auth via ?access_token=. */
    @GetMapping(value = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events() { return events.connect(current.user()); }
}
