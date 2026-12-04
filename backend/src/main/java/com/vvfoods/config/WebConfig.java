package com.vvfoods.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import java.nio.file.Path;

/** Serves uploaded menu photos from the upload directory at /uploads/**. */
@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final AppProps props;
    public WebConfig(AppProps props) { this.props = props; }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry r) {
        String dir = Path.of(props.uploadDir()).toAbsolutePath().normalize().toUri().toString();
        r.addResourceHandler("/uploads/**").addResourceLocations(dir).setCachePeriod(31536000);
    }
}
