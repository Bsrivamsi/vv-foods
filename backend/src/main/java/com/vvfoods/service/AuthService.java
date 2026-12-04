package com.vvfoods.service;

import com.vvfoods.config.ApiException;
import com.vvfoods.config.JwtService;
import com.vvfoods.model.User;
import com.vvfoods.repo.UserRepo;
import com.vvfoods.web.Dto;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Optional;

@Service
public class AuthService {
    private final UserRepo users;
    private final PasswordEncoder enc;
    private final JwtService jwt;

    public AuthService(UserRepo users, PasswordEncoder enc, JwtService jwt) { this.users = users; this.enc = enc; this.jwt = jwt; }

    /** Self sign-up: always creates a customer. Staff accounts are made by an admin. */
    @Transactional
    public Dto.AuthRes register(Dto.RegisterReq r) {
        String email = r.email.trim().toLowerCase();
        String phone = Phones.normalize(r.phone);
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("An account with this email already exists. Please sign in.");
        if (users.existsByPhone(phone)) throw ApiException.conflict("An account with this mobile number already exists. Please sign in.");
        checkPasswordRules(r.password);
        User u = new User();
        u.fullName = r.fullName.trim();
        u.email = email;
        u.phone = phone;
        u.role = User.Role.customer;
        u.passwordHash = enc.encode(r.password);
        users.save(u);
        return new Dto.AuthRes(jwt.issue(u), u);
    }

    public Dto.AuthRes login(Dto.LoginReq r) {
        String id = r.identifier.trim();
        Optional<User> found = id.contains("@") ? users.findByEmailIgnoreCase(id.toLowerCase())
                : Phones.looksLikePhone(id) ? users.findByPhone(Phones.normalize(id)) : Optional.empty();
        User u = found.filter(x -> enc.matches(r.password, x.passwordHash))
                .orElseThrow(() -> ApiException.unauthorized("Incorrect email/mobile or password"));
        if (!u.isActive) throw ApiException.forbidden("Your account is disabled. Please contact VV Foods.");
        return new Dto.AuthRes(jwt.issue(u), u);
    }

    @Transactional
    public User updateProfile(User u, Dto.ProfilePatch p) {
        if (p.fullName != null) {
            String n = p.fullName.trim();
            if (n.length() < 2 || n.length() > 80) throw ApiException.bad("Please enter your name");
            u.fullName = n;
        }
        if (p.phone != null && !p.phone.isBlank()) {
            String ph = Phones.normalize(p.phone);
            if (!ph.equals(u.phone) && users.existsByPhone(ph)) throw ApiException.conflict("This mobile number is used by another account");
            u.phone = ph;
        }
        return users.save(u);
    }

    /** Same rules as sign-up: 8–72 characters with at least one letter and one number. */
    public static void checkPasswordRules(String pw) {
        if (pw == null || pw.length() < 8) throw ApiException.bad("Password must be at least 8 characters");
        if (pw.length() > 72) throw ApiException.bad("Password must be at most 72 characters");
        if (!pw.matches(".*[A-Za-z].*") || !pw.matches(".*\\d.*"))
            throw ApiException.bad("Password must contain at least one letter and one number");
    }

    /** Sets a new password and signs the user out everywhere else (older tokens stop working). */
    @Transactional
    public User setPassword(User u, String newPassword, boolean mustChange) {
        checkPasswordRules(newPassword);
        u.passwordHash = enc.encode(newPassword);
        u.tokenVersion = u.tokenVersion() + 1;
        u.passwordChangedAt = java.time.Instant.now();
        u.mustChangePassword = mustChange;
        return users.save(u);
    }

    /** Returns a fresh token, because the change invalidates every token issued before it (including the current one). */
    @Transactional
    public Dto.AuthRes changePassword(User u, Dto.PasswordChange p) {
        if (!enc.matches(p.currentPassword, u.passwordHash)) throw ApiException.bad("Current password is incorrect");
        if (enc.matches(p.newPassword, u.passwordHash)) throw ApiException.bad("Choose a new password that is different from the current one");
        setPassword(u, p.newPassword, false);
        return new Dto.AuthRes(jwt.issue(u), u);
    }

    /** Admin fallback: give a rider or customer a temporary password; they must change it after signing in. */
    @Transactional
    public void adminTempPassword(User admin, String userId, String tempPassword) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        if (u.role == User.Role.admin) throw ApiException.bad("Admins reset their own password with “Forgot password?” on the sign-in page");
        if (u.id.equals(admin.id)) throw ApiException.bad("Use Change password for your own account");
        setPassword(u, tempPassword, true);
    }

    @Transactional
    public User createStaff(String name, String phone, String email, String password, User.Role role) {
        String em = email.trim().toLowerCase();
        String ph = Phones.normalize(phone);
        if (users.existsByEmailIgnoreCase(em)) throw ApiException.conflict("A user with this email already exists");
        if (users.existsByPhone(ph)) throw ApiException.conflict("A user with this mobile number already exists");
        User u = new User();
        u.fullName = name.trim(); u.email = em; u.phone = ph; u.role = role; u.passwordHash = enc.encode(password);
        return users.save(u);
    }
}
