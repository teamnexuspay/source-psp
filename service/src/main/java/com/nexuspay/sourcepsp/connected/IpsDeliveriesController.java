package com.nexuspay.sourcepsp.connected;

import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.Status;
import com.nexuspay.sourcepsp.iso20022.NexusMessage;
import com.nexuspay.sourcepsp.iso20022.ValidationResult;
import com.nexuspay.sourcepsp.iso20022.XsdValidator;
import com.nexuspay.sourcepsp.payments.PaymentService;
import com.nexuspay.sourcepsp.payments.PaymentStore;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Where source-ips-operator delivers NexusPay's answers (README 4): pacs.002 (the payment's status), acmt.024 (a
 * recipient check answered late) and admi.002 (a message of this PSP rejected after 202). Each is checked against its
 * Nexus XSD (400 otherwise), journaled (a repeat is ignored) and answered 202.
 */
@RestController
@Connected
@Tag(name = "6. Deliveries from source-ips-operator")
public class IpsDeliveriesController {

    private static final Logger log = LoggerFactory.getLogger(IpsDeliveriesController.class);

    private final XsdValidator validator;
    private final MessageJournal journal;
    private final PaymentService payments;
    private final PaymentStore store;
    private final LookupWaiters waiters;

    public IpsDeliveriesController(XsdValidator validator, MessageJournal journal, PaymentService payments, PaymentStore store,
                                   LookupWaiters waiters) {
        this.validator = validator;
        this.journal = journal;
        this.payments = payments;
        this.store = store;
        this.waiters = waiters;
    }

    @Operation(summary = "A payment's status (pacs.002)", description = "ACCC completes the payment; RJCT or BLCK refunds the sender once; PDNG marks it pending.")
    @PostMapping(path = "/iso20022/pacs002", consumes = {"application/xml", "text/xml"})
    public ResponseEntity<Object> pacs002(@RequestBody byte[] xml) {
        Optional<ResponseEntity<Object>> bad = check(xml, NexusMessage.PACS_002_OUTBOUND);
        if (bad.isPresent()) {
            return bad.get();
        }
        XmlFields f = XmlFields.of(xml);
        String msgId = f.text("GrpHdr", "MsgId");
        String uetr = f.text("TxInfAndSts", "OrgnlUETR");
        if (journal.record("RECEIVED", "pacs.002.001.15", msgId, uetr, xml)) {
            String status = f.text("TxInfAndSts", "TxSts");
            String reason = f.text("StsRsnInf", "Rsn", "Cd");
            boolean known = payments.applyStatus(uetr, new Status("PDNG".equals(status) ? "PENDING" : status, reason, null,
                    "PDNG".equals(status) ? null : Instant.now())).isPresent();
            if (!known) {
                log.warn("pacs.002 {} for an unknown payment {}", msgId, uetr);
            }
        }
        return accepted(msgId);
    }

    @Operation(summary = "A recipient check's answer (acmt.024)", description = "Handed to the waiting lookup by its Verification ID; a late one is only journaled.")
    @PostMapping(path = "/iso20022/acmt024", consumes = {"application/xml", "text/xml"})
    public ResponseEntity<Object> acmt024(@RequestBody byte[] xml) {
        Optional<ResponseEntity<Object>> bad = check(xml, NexusMessage.ACMT_024_OUTBOUND);
        if (bad.isPresent()) {
            return bad.get();
        }
        XmlFields f = XmlFields.of(xml);
        String msgId = f.text("Assgnmt", "MsgId");
        if (journal.record("RECEIVED", "acmt.024.001.04", msgId, null, xml) && !waiters.complete(f.text("Rpt", "OrgnlId"), xml)) {
            log.info("acmt.024 {} came after its lookup gave up", msgId);
        }
        return accepted(msgId);
    }

    @Operation(summary = "A technical rejection (admi.002)", description = "If it rejects one of this PSP's pacs.008, the payment is rejected with that code and refunded.")
    @PostMapping(path = "/iso20022/admi002", consumes = {"application/xml", "text/xml"})
    public ResponseEntity<Object> admi002(@RequestBody byte[] xml) {
        Optional<ResponseEntity<Object>> bad = check(xml, NexusMessage.ADMI_002_OUTBOUND);
        if (bad.isPresent()) {
            return bad.get();
        }
        XmlFields f = XmlFields.of(xml);
        String ref = f.text("RltdRef", "Ref");
        if (journal.record("RECEIVED", "admi.002.001.01", ref, null, xml)) {
            String reason = f.text("Rsn", "RjctgPtyRsn");
            store.uetrByMsgId(ref).ifPresentOrElse(
                    uetr -> payments.applyStatus(uetr, new Status("RJCT", reason, null, Instant.now())),
                    () -> log.warn("admi.002 {} for {} matches no payment", reason, ref));
        }
        return accepted(ref);
    }

    private Optional<ResponseEntity<Object>> check(byte[] xml, NexusMessage m) {
        ValidationResult r = validator.validate(xml, m);
        if (r.valid()) {
            return Optional.empty();
        }
        String first = r.errors().isEmpty() ? "not a " + m.messageName() : r.errors().getFirst().toString();
        return Optional.of(ResponseEntity.badRequest().body(Map.of("statusCode", "RJCT", "reasonCode", "TE001",
                "description", m.messageName() + " fails its Nexus XSD: " + first)));
    }

    private static ResponseEntity<Object> accepted(String reference) {
        return ResponseEntity.accepted().body(Map.of("status", "ACCEPTED_FOR_PROCESSING", "reference", reference == null ? "" : reference));
    }
}
