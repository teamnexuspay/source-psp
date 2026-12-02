package com.nexuspay.sourcepsp.connected;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;

/** Active when source-ips-operator is configured ({@code source-psp.source-ips.url}): demo and live sessions use it. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@ConditionalOnExpression("'${source-psp.source-ips.url:}' != ''")
public @interface Connected { }
