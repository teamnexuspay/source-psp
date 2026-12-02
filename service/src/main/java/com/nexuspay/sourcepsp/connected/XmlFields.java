package com.nexuspay.sourcepsp.connected;

import java.io.ByteArrayInputStream;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/** Reads a few fields of an XSD-valid message by local names: the first {@code path[0]}, then direct children. */
final class XmlFields {

    private final Element root;

    private XmlFields(Element root) {
        this.root = root;
    }

    static XmlFields of(byte[] xml) {
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            f.setNamespaceAware(true);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            return new XmlFields(f.newDocumentBuilder().parse(new ByteArrayInputStream(xml)).getDocumentElement());
        } catch (Exception e) {
            throw new IllegalArgumentException("not XML", e);
        }
    }

    String text(String... path) {
        NodeList first = root.getElementsByTagNameNS("*", path[0]);
        for (int i = 0; i < first.getLength(); i++) {
            Element e = (Element) first.item(i);
            for (int p = 1; p < path.length && e != null; p++) {
                e = child(e, path[p]);
            }
            if (e != null) {
                return e.getTextContent().trim();
            }
        }
        return null;
    }

    private static Element child(Element parent, String name) {
        for (Node n = parent.getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element e && name.equals(e.getLocalName())) {
                return e;
            }
        }
        return null;
    }
}
