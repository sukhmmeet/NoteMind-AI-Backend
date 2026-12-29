package com.dhaliwal.notemind.service;

import com.dhaliwal.notemind.exception.InvalidNoteException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Semaphore;

@Service
public class PdfTextService {
    private static final int MAX_CHARS = 100_000;
    private final Semaphore slots = new Semaphore(2);

    public record Draft(String title, String content, int pages) {}

    public Draft extract(String name, byte[] bytes) {
        if (bytes.length < 5 || !"%PDF-".equals(new String(bytes, 0, 5, StandardCharsets.US_ASCII))) {
            throw new InvalidNoteException("The upload is not a PDF.");
        }
        if (!slots.tryAcquire()) throw new InvalidNoteException("PDF import is busy. Try again shortly.");
        try (PDDocument pdf = Loader.loadPDF(bytes)) {
            if (pdf.isEncrypted()) throw new InvalidNoteException("Choose an unencrypted PDF.");
            int pages = pdf.getNumberOfPages();
            if (pages > 100) throw new InvalidNoteException("Split the PDF into sections of at most 100 pages.");
            StringBuilder text = new StringBuilder();
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            stripper.writeText(pdf, new Writer() {
                @Override public void write(char[] data, int offset, int length) {
                    if (length > MAX_CHARS - text.length()) {
                        throw new InvalidNoteException("Split the PDF into sections under 100,000 characters.");
                    }
                    text.append(data, offset, length);
                }
                @Override public void close() {}
                @Override public void flush() {}
            });
            String content = text.toString().replace("\u0000", "").strip();
            if (content.isBlank()) throw new InvalidNoteException("No selectable text found. Scanned pages need OCR first.");
            String title = name == null ? "" : name.replace('\\', '/');
            title = title.substring(title.lastIndexOf('/') + 1).replaceFirst("(?i)\\.pdf$", "")
                    .replaceAll("\\p{Cntrl}", "").strip();
            if (title.isBlank()) title = "Imported note";
            return new Draft(title.substring(0, Math.min(150, title.length())), content, pages);
        } catch (InvalidPasswordException ex) {
            throw new InvalidNoteException("Choose an unencrypted PDF.");
        } catch (InvalidNoteException ex) {
            throw ex;
        } catch (IOException | RuntimeException ex) {
            throw new InvalidNoteException("The PDF is damaged or unreadable.");
        } finally {
            slots.release();
        }
    }
}
