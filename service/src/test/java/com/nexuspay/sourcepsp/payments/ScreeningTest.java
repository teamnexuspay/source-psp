package com.nexuspay.sourcepsp.payments;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nexuspay.sourcepsp.core.ApiException;
import org.junit.jupiter.api.Test;

class ScreeningTest {

    @Test
    void blocksListedNamesOnly() {
        Screening s = new Screening("Blocked Person, ACME Sanctioned");
        assertThatThrownBy(() -> s.check("Mr BLOCKED person")).isInstanceOf(ApiException.class).hasMessageContaining("compliance");
        assertThatCode(() -> s.check("Tan Wei Ling", null)).doesNotThrowAnyException();
        assertThatCode(() -> new Screening("").check("anyone")).doesNotThrowAnyException();
    }

    @Test
    void reasonTextsAreReadable() {
        assertThat(ReasonTexts.of("AM04")).contains("not enough money");
        assertThat(ReasonTexts.of("ZZ99")).contains("ZZ99");
        assertThat(ReasonTexts.of(null)).isNull();
    }
}
