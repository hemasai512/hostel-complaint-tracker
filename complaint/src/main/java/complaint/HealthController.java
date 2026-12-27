package complaint;

import javax.sql.DataSource;
import java.sql.SQLException;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    private static final Logger log = LoggerFactory.getLogger(HealthController.class);

    private final DataSource dataSource;

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping("/")
    public Map<String, String> health() {
        return Map.of("status", "ok", "service", "hostel-complaint-tracker-api");
    }

    @GetMapping("/health/database")
    public ResponseEntity<Map<String, String>> databaseHealth() {
        try (var connection = dataSource.getConnection()) {
            boolean valid = connection.isValid(5);
            if (valid) {
                return ResponseEntity.ok(Map.of("database", "ok"));
            }
        } catch (SQLException ex) {
            log.error("Database health check failed", ex);
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("database", "unavailable"));
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("database", "unavailable"));
    }
}
