package complaint;

import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {

    private static final String ADMIN_EMAIL = "admin@hostel.com";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    @Column(unique = true)
    private String email;

    @Column(unique = true)
    private String mobile;

    private String password;
    private String role = "STUDENT";
    @Column(name = "account_status", nullable = false, length = 20, columnDefinition = "varchar(20) default 'ACTIVE'")
    private String accountStatus = "ACTIVE";

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getMobile() { return mobile; }
    public void setMobile(String mobile) { this.mobile = mobile; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getAccountStatus() { return accountStatus; }
    public void setAccountStatus(String accountStatus) { this.accountStatus = accountStatus; }

    @PrePersist
    private void initializeAccountStatus() {
        if (accountStatus == null || accountStatus.isBlank()) {
            accountStatus = "ACTIVE";
        }
    }

    public boolean isAdmin() {
        return "ADMIN".equals(role) && ADMIN_EMAIL.equalsIgnoreCase(email);
    }
}
