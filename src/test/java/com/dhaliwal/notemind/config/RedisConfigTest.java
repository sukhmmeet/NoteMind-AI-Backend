package com.dhaliwal.notemind.config;

import com.dhaliwal.notemind.dto.NoteDto;
import com.dhaliwal.notemind.dto.TagDto;
import com.dhaliwal.notemind.entity.type.SummaryType;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RedisConfigTest {

    @Test
    void noteDtoSerializerRoundTripsTypedDtoAndNestedValues() {
        RedisConfig config = new RedisConfig();
        JacksonJsonRedisSerializer<NoteDto> serializer = config.noteDtoRedisSerializer();

        TagDto tag = new TagDto();
        tag.setId(7L);
        tag.setName("backend");
        NoteDto original = NoteDto.builder()
                .id(42L)
                .title("Redis page")
                .summaryType(SummaryType.SHORT)
                .createdAt(LocalDateTime.of(2027, 1, 1, 12, 30))
                .tags(List.of(tag))
                .build();

        NoteDto restored = serializer.deserialize(serializer.serialize(original));

        assertEquals(original.getId(), restored.getId());
        assertEquals(original.getTitle(), restored.getTitle());
        assertEquals(original.getSummaryType(), restored.getSummaryType());
        assertEquals(original.getCreatedAt(), restored.getCreatedAt());
        assertEquals(original.getTags(), restored.getTags());
    }
}

