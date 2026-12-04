package com.vvfoods.config;

import com.vvfoods.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey key;
    private final int ttlHours;

    public JwtService(AppProps props) {
        byte[] bytes = props.jwt().secret().getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) throw new IllegalStateException("app.jwt.secret (JWT_SECRET) must be at least 32 characters");
        this.key = Keys.hmacShaKeyFor(bytes);
        this.ttlHours = props.jwt().ttlHours();
    }

    public String issue(User u) {
        Instant now = Instant.now();
        return Jwts.builder().subject(u.id).claim("role", u.role.name())
                .issuedAt(Date.from(now)).expiration(Date.from(now.plus(ttlHours, ChronoUnit.HOURS)))
                .signWith(key).compact();
    }

    /** Returns the user id, or null if the token is invalid/expired. */
    public String verify(String token) {
        try {
            Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            return c.getSubject();
        } catch (Exception e) {
            return null;
        }
    }
}
