package com.vvfoods.config;

import com.vvfoods.model.User;
import com.vvfoods.repo.UserRepo;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Access to the signed-in user for the current request. */
@Component
public class Current {
    private final UserRepo users;
    public Current(UserRepo users) { this.users = users; }

    public String idOrNull() {
        var a = SecurityContextHolder.getContext().getAuthentication();
        return a != null && a.getPrincipal() instanceof String s && !"anonymousUser".equals(s) ? s : null;
    }

    public User user() {
        String id = idOrNull();
        if (id == null) throw ApiException.unauthorized("Please sign in");
        User u = users.findById(id).orElseThrow(() -> ApiException.unauthorized("Please sign in"));
        if (!u.isActive) throw ApiException.forbidden("Your account is disabled");
        return u;
    }
}
