package complaint;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/complaints")
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:3000", "${FRONTEND_URL:http://localhost:5173}"})
public class ComplaintController {

    // What the admin sends when assigning / updating / resolving
    public record AdminAction(Long adminId, String staffName, String message, String remarks) {}

    private final ComplaintService service;

    public ComplaintController(ComplaintService service) {
        this.service = service;
    }

    @GetMapping
    public List<Complaint> getAll(@RequestParam(required = false) Long userId) {
        return service.getAll(userId);
    }

    @GetMapping("/admin")
    public List<Complaint> getAllForAdmin(@RequestParam Long adminId) {
        return service.getAllForAdmin(adminId);
    }

    @GetMapping("/{id}")
    public Complaint getById(@PathVariable Long id) {
        return service.getById(id);
    }

    @GetMapping("/{id}/tracking")
    public List<ComplaintTracking> getTracking(@PathVariable Long id,
                                               @RequestParam(required = false) Long userId) {
        return service.getTracking(id, userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Complaint create(@Valid @RequestBody Complaint complaint) {
        return service.create(complaint);
    }

    @PutMapping("/{id}")
    public Complaint update(@PathVariable Long id, @Valid @RequestBody Complaint complaint) {
        return service.update(id, complaint);
    }

    @PutMapping("/{id}/assign")
    public Complaint assign(@PathVariable Long id, @RequestBody AdminAction body) {
        return service.assign(id, body.adminId(), body.staffName());
    }

    @PutMapping("/{id}/on-the-way")
    public Complaint onTheWay(@PathVariable Long id, @RequestBody AdminAction body) {
        return service.markOnTheWay(id, body.adminId(), body.message());
    }

    @PutMapping("/{id}/resolve")
    public Complaint resolve(@PathVariable Long id, @RequestBody AdminAction body) {
        return service.resolve(id, body.adminId(), body.remarks());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}