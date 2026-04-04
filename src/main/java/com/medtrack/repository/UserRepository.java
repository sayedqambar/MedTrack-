package com.medtrack.repository;

import com.medtrack.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    Optional<User> findByShareToken(String shareToken);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);

    long countByRole(User.UserRole role);

    long countByEmailVerifiedTrue();

    List<User> findAllByOrderByCreatedAtDesc();
}
