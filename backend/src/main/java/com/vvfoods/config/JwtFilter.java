package com.vvfoods.config;

import com.vvfoods.repo.UserRepo;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.List;

/**
 * Reads "Authorization: Bearer <jwt>" (or ?access_token= for the SSE stream, since EventSource cannot set headers),
 * loads the user and checks it is still active and the token was issued after the last password change. Role changes / deactivation take effect immediately.
 */
@Component
public class JwtFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final UserRepo users;

    public JwtFilter(JwtService jwt, UserRepo users) { this.jwt = jwt; this.users = users; }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String token = null;
        String h = req.getHeader("Authorization");
        if (h != null && h.startsWith("Bearer ")) token = h.substring(7);
        else if (req.getRequestURI().endsWith("/api/events")) token = req.getParameter("access_token");
        if (token != null) {
            JwtService.Verified v = jwt.verifyFull(token);
            if (v != null) {
                // tokens issued before a password change/reset carry an older version and are rejected
                users.findById(v.userId()).filter(u -> u.isActive && u.tokenVersion() == v.tokenVersion()).ifPresent(u -> {
                    var auth = new UsernamePasswordAuthenticationToken(u.id, null, List.of(new SimpleGrantedAuthority("ROLE_" + u.role.name())));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                });
            }
        }
        chain.doFilter(req, res);
    }
}
