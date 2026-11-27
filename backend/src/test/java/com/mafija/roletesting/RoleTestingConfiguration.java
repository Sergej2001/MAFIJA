package com.mafija.roletesting;

import com.mafija.backend.service.RoleAssignmentService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.file.Path;

@Configuration(proxyBeanMethods = false)
@Profile("role-testing")
class RoleTestingConfiguration {

    @Bean
    @Primary
    RoleAssignmentService localRoleAssignment(
            ObjectMapper mapper,
            @Value("${MAFIJA_ROLE_TEST_DIR:${user.home}/.local/state/mafija-role-testing/rooms}") String directory
    ) throws IOException {
        return new LocalRoleAssignment(mapper, Path.of(directory));
    }
}
