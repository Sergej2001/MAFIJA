package com.mafija.roletesting;

import com.mafija.backend.BackendApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;

public final class RoleTestingApplication {

    private RoleTestingApplication() {}

    public static void main(String[] args) {
        int port = Integer.getInteger("mafija.role-testing.port", 8082);
        String address = System.getProperty("mafija.role-testing.address", "0.0.0.0");
        new SpringApplicationBuilder(BackendApplication.class, RoleTestingConfiguration.class)
                .profiles("role-testing")
                .run("--server.port=" + port, "--server.address=" + address,
                        "--debug=false", "--trace=false", "--logging.level.root=INFO",
                        "--logging.level.web=WARN", "--logging.level.org.springframework.web=WARN");
    }
}
