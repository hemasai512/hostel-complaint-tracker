package complaint;

import javax.sql.DataSource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthController {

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
        } catch (Exception ignored) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("database", "unavailable"));
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("database", "unavailable"));
    }
}
