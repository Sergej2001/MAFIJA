package com.mafija.backend.controller;

import org.springframework.boot.autoconfigure.condition.ConditionalOnResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
@ConditionalOnResource(resources = "classpath:/static/tv/index.html")
class CinemaTvController {

    @GetMapping("/tv")
    String tvRedirect() {
        return "redirect:/tv/";
    }

    @GetMapping("/tv/")
    String tv() {
        return "forward:/tv/index.html";
    }

    @GetMapping("/api/cinema/health")
    ResponseEntity<Void> health() {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
