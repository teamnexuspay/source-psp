package com.nexuspay.sourcepsp.nexus;

import com.nexuspay.sourcepsp.iso20022.NexusMessage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Arrays;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lists the Nexus message profiles this service can validate. Doubles as a smoke test of the wiring. */
@RestController
@RequestMapping("/api/nexus")
@Tag(name = "Nexus messages")
public class NexusController {

    /** One Nexus message profile. */
    public record MessageProfile(String message, String direction, String xsd, String description) { }

    @Operation(summary = "The ISO 20022 messages this service can validate",
            description = "Each Nexus message profile (pacs.008, pacs.002, acmt.023, acmt.024, …) with its direction and the XSD it "
                    + "is checked against. Also a quick check that the service is wired up.")
    @GetMapping("/messages")
    public List<MessageProfile> messages() {
        return Arrays.stream(NexusMessage.values())
                .map(m -> new MessageProfile(m.messageName(), m.direction().name(), m.xsdFileName(), m.description()))
                .toList();
    }
}
