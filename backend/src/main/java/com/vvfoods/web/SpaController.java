package com.vvfoods.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** When the React build is bundled into the jar (static/), "/" serves the app. The app uses hash routes, so nothing else is needed. */
@Controller
public class SpaController {
    @GetMapping("/") public String index() { return "forward:/index.html"; }
}
