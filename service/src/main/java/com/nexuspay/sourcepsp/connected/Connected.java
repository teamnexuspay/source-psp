package com.nexuspay.sourcepsp.connected;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Profile;

/** Active when source-ips-operator is configured and this is not the demo. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Profile("!demo")
@ConditionalOnExpression("'${source-psp.source-ips.url:}' != ''")
public @interface Connected { }
