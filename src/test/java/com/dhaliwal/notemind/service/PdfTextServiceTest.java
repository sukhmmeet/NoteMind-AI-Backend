package com.dhaliwal.notemind.service;

import com.dhaliwal.notemind.exception.InvalidNoteException;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;

class PdfTextServiceTest {
    private final PdfTextService extractor = new PdfTextService();

    private byte[] pdf(String text, int pages) throws IOException {
        try (PDDocument doc = new PDDocument(); var out = new ByteArrayOutputStream()) {
            for (int i = 0; i < pages; i++) {
                PDPage page = new PDPage();
                doc.addPage(page);
                if (text == null) continue;
                try (var stream = new PDPageContentStream(doc, page)) {
                    stream.beginText();
                    stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                    stream.newLineAtOffset(40, 720);
                    stream.showText(text + i);
                    stream.endText();
                }
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    @Test void extractsMultiplePagesAndStripsPath() throws IOException {
        var draft = extractor.extract("path/Week 1.PDF", pdf("Page ", 2));
        assertEquals("Week 1", draft.title());
        assertEquals(2, draft.pages());
        assertTrue(draft.content().contains("Page 0"));
        assertTrue(draft.content().contains("Page 1"));
    }

    @Test void rejectsFakeEmptyAndOversizedDocuments() {
        assertThrows(InvalidNoteException.class, () -> extractor.extract("n.pdf", new byte[]{1,2}));
        assertThrows(InvalidNoteException.class, () -> extractor.extract("n.pdf", pdf(null, 1)));
        assertThrows(InvalidNoteException.class, () -> extractor.extract("n.pdf", pdf(null, 101)));
    }
}
