package com.mafija.roletesting;

import com.mafija.backend.BackendApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;

public final class RoleTestingApplication {

    private RoleTestingApplication() {}

    public static void main(String[] args) {
        new SpringApplicationBuilder(BackendApplication.class, RoleTestingConfiguration.class)
                .profiles("role-testing")
                .run("--server.port=8082", "--server.address=0.0.0.0",
                        "--debug=false", "--trace=false", "--logging.level.root=INFO",
                        "--logging.level.web=WARN", "--logging.level.org.springframework.web=WARN");
    }
}
