package complaint;

import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/complaints")
@CrossOrigin(
        origins = {"http://localhost:5173", "http://localhost:3000", "${FRONTEND_URL:http://localhost:5173}"},
        allowCredentials = "true")
public class ComplaintController {

    // What the admin sends when assigning / updating / resolving
    public record AdminAction(Long adminId, String staffName, String message, String remarks) {}

    private final ComplaintService service;

    public ComplaintController(ComplaintService service) {
        this.service = service;
    }

    @GetMapping
    public List<Complaint> getAll(
            @RequestParam(required = false) Long userId,
            HttpServletRequest request) {
        User currentUser = currentUser(request);
        if (!currentUser.isAdmin() && userId != null) {
            userId = currentUser.getId();
        }
        return service.getAll(userId);
    }

    @GetMapping("/admin")
    public List<Complaint> getAllForAdmin(@RequestParam Long adminId, HttpServletRequest request) {
        return service.getAllForAdmin(currentUser(request).getId());
    }

    @GetMapping("/{id}")
    public Complaint getById(@PathVariable Long id, HttpServletRequest request) {
        Complaint complaint = service.getById(id);
        User currentUser = currentUser(request);
        if (!currentUser.isAdmin() && !currentUser.getId().equals(complaint.getUserId())) {
            throw new ForbiddenException("You cannot view this complaint.");
        }
        return complaint;
    }

    @GetMapping("/{id}/tracking")
    public List<ComplaintTracking> getTracking(@PathVariable Long id,
                                               @RequestParam(required = false) Long userId,
                                               HttpServletRequest request) {
        return service.getTracking(id, currentUser(request).getId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Complaint create(@Valid @RequestBody Complaint complaint, HttpServletRequest request) {
        complaint.setUserId(currentUser(request).getId());
        return service.create(complaint);
    }

    @PutMapping("/{id}")
    public Complaint update(@PathVariable Long id,
                            @RequestParam Long adminId,
                            @Valid @RequestBody Complaint complaint,
                            HttpServletRequest request) {
        return service.update(id, currentUser(request).getId(), complaint);
    }

    @PutMapping("/{id}/assign")
    public Complaint assign(@PathVariable Long id, @RequestBody AdminAction body, HttpServletRequest request) {
        return service.assign(id, currentUser(request).getId(), body.staffName());
    }

    @PutMapping("/{id}/on-the-way")
    public Complaint onTheWay(@PathVariable Long id, @RequestBody AdminAction body, HttpServletRequest request) {
        return service.markOnTheWay(id, currentUser(request).getId(), body.message());
    }

    @PutMapping("/{id}/resolve")
    public Complaint resolve(@PathVariable Long id, @RequestBody AdminAction body, HttpServletRequest request) {
        return service.resolve(id, currentUser(request).getId(), body.remarks());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @RequestParam Long adminId, HttpServletRequest request) {
        service.delete(id, currentUser(request).getId());
    }

    private User currentUser(HttpServletRequest request) {
        return (User) request.getAttribute(SessionAuthenticationInterceptor.AUTHENTICATED_USER);
    }
}