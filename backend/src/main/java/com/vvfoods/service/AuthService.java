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
        if (!r.password.matches(".*[A-Za-z].*") || !r.password.matches(".*\\d.*"))
            throw ApiException.bad("Password must contain at least one letter and one number");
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

    @Transactional
    public void changePassword(User u, Dto.PasswordChange p) {
        if (!enc.matches(p.currentPassword, u.passwordHash)) throw ApiException.bad("Current password is incorrect");
        u.passwordHash = enc.encode(p.newPassword);
        users.save(u);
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
