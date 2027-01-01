package com.dhaliwal.notemind.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Table(indexes = {
        @Index(name = "idx_refresh_token_user", columnList = "user_id")
}, uniqueConstraints = @UniqueConstraint(name = "uk_refresh_token_token", columnNames = "token"))
public class RefreshToken {

    @Id
    @SequenceGenerator(
            name = "refresh_token_id_generator",
            sequenceName = "refresh_token_id_seq",
            allocationSize = 1
    )
    @GeneratedValue(
            strategy = GenerationType.SEQUENCE,
            generator = "refresh_token_id_generator"
    )
    private Long id;

    @Column(nullable = false)
    private String token;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Instant expiryDate;

    @Column(nullable = false)
    private boolean revoked;
}
