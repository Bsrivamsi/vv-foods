package com.vvfoods.service;

import com.vvfoods.config.ApiException;
import com.vvfoods.model.PasswordResetCode;
import com.vvfoods.model.User;
import com.vvfoods.repo.PasswordResetCodeRepo;
import com.vvfoods.repo.UserRepo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * "Forgot password" for every role (customers, admins, riders):
 * request a 6-digit code by email or mobile → enter code + new password.
 * Codes are BCrypt-hashed, expire after 10 minutes, allow 5 wrong tries, and requests are limited to
 * 1 per minute and 5 per hour per account (plus a per-IP limit). Responses never reveal whether an account exists.
 */
@Service
public class PasswordResetService {
    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    public static final String GENERIC = "If an account exists for these details, we've sent a 6-digit reset code to its email address. The code is valid for 10 minutes.";
    private static final String BAD_CODE = "That code is invalid or has expired. Please check it or request a new one.";
    private static final int TTL_MIN = 10, MAX_ATTEMPTS = 5, PER_HOUR = 5, IP_PER_HOUR = 30;
    private static final SecureRandom RND = new SecureRandom();

    private final UserRepo users; private final PasswordResetCodeRepo codes; private final PasswordEncoder enc;
    private final MailService mail; private final AuthService auth;
    private final Map<String, Deque<Instant>> ipHits = new ConcurrentHashMap<>();

    public PasswordResetService(UserRepo users, PasswordResetCodeRepo codes, PasswordEncoder enc, MailService mail, AuthService auth) {
        this.users = users; this.codes = codes; this.enc = enc; this.mail = mail; this.auth = auth;
    }

    private Optional<User> find(String identifier) {
        if (identifier == null) return Optional.empty();
        String id = identifier.trim();
        if (id.isEmpty()) return Optional.empty();
        return id.contains("@") ? users.findByEmailIgnoreCase(id.toLowerCase())
                : Phones.looksLikePhone(id) ? users.findByPhone(Phones.normalize(id)) : Optional.empty();
    }

    private void ipLimit(String ip) {
        if (ip == null) return;
        Instant hourAgo = Instant.now().minus(1, ChronoUnit.HOURS);
        Deque<Instant> q = ipHits.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && q.peekFirst().isBefore(hourAgo)) q.pollFirst();
            if (q.size() >= IP_PER_HOUR) throw ApiException.tooMany("Too many requests. Please try again later.");
            q.addLast(Instant.now());
        }
    }

    /** Always returns the same generic message. */
    @Transactional
    public String request(String identifier, String ip) {
        ipLimit(ip);
        Optional<User> found = find(identifier).filter(u -> u.isActive);
        if (found.isEmpty()) { enc.encode("timing-equaliser"); return GENERIC; }
        User u = found.get();
        Instant now = Instant.now();
        if (codes.countByUserIdAndCreatedAtAfter(u.id, now.minus(1, ChronoUnit.MINUTES)) >= 1
                || codes.countByUserIdAndCreatedAtAfter(u.id, now.minus(1, ChronoUnit.HOURS)) >= PER_HOUR) {
            log.info("Password reset request for user {} throttled", u.id);
            return GENERIC;
        }
        // only the newest code is valid
        codes.findByUserIdAndUsedAtIsNull(u.id).forEach(c -> { c.usedAt = now; codes.save(c); });
        String code = String.format("%06d", RND.nextInt(1_000_000));
        PasswordResetCode c = new PasswordResetCode();
        c.userId = u.id; c.codeHash = enc.encode(code); c.createdAt = now; c.expiresAt = now.plus(TTL_MIN, ChronoUnit.MINUTES); c.attempts = 0;
        codes.save(c);
        String text = "Hi " + (u.fullName == null || u.fullName.isBlank() ? "there" : u.fullName.split(" ")[0]) + ",\n\n"
                + "Your VV Foods password reset code is: " + code + "\n\n"
                + "It is valid for " + TTL_MIN + " minutes. If you did not ask to reset your password, you can ignore this email; your password will not change.\n\n"
                + "— VV Foods";
        boolean sent = mail.enabled() && u.email != null && mail.send(u.email, "Your VV Foods password reset code: " + code, text);
        if (!sent) log.warn("[DEV] Password reset code for {} ({}): {} (email not configured or user has no email; valid {} min)",
                u.email != null ? u.email : u.phone, u.role, code, TTL_MIN);
        return GENERIC;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void reset(String identifier, String code, String newPassword) {
        AuthService.checkPasswordRules(newPassword);
        User u = find(identifier).filter(x -> x.isActive).orElseThrow(() -> ApiException.bad(BAD_CODE));
        PasswordResetCode c = codes.findFirstByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(u.id).orElseThrow(() -> ApiException.bad(BAD_CODE));
        Instant now = Instant.now();
        if (c.expiresAt == null || now.isAfter(c.expiresAt)) throw ApiException.bad(BAD_CODE);
        int attempts = c.attempts == null ? 0 : c.attempts;
        if (attempts >= MAX_ATTEMPTS) throw ApiException.bad("Too many wrong attempts. Please request a new code.");
        String clean = code == null ? "" : code.replaceAll("\\s", "");
        if (!clean.matches("\\d{6}") || !enc.matches(clean, c.codeHash)) {
            c.attempts = attempts + 1;
            if (c.attempts >= MAX_ATTEMPTS) c.usedAt = now; // burn the code
            codes.save(c);
            throw ApiException.bad(c.attempts >= MAX_ATTEMPTS ? "Too many wrong attempts. Please request a new code." : BAD_CODE);
        }
        c.usedAt = now;
        codes.save(c);
        auth.setPassword(u, newPassword, false);
        log.info("Password reset completed for user {}", u.id);
    }

    @Scheduled(fixedRate = 6 * 3600_000L, initialDelay = 300_000L)
    @Transactional
    public void cleanup() {
        codes.deleteByCreatedAtBefore(Instant.now().minus(2, ChronoUnit.DAYS));
        Instant hourAgo = Instant.now().minus(1, ChronoUnit.HOURS);
        ipHits.entrySet().removeIf(e -> { synchronized (e.getValue()) { return e.getValue().isEmpty() || e.getValue().peekLast().isBefore(hourAgo); } });
    }
}
