# Security & Sanitization Regression Test

This document contains simulated XSS vectors to verify that DOMPurify 3.1 neutralizes all malicious tags and attributes.

---

## 1. Script Tag Injection
<script>alert('XSS Script Executed - FAILURE');</script>
*Expected result: The script tag is stripped and does not execute.*

---

## 2. Image Event Handler Injection
<img src="invalid_image.png" onerror="alert('XSS Image onerror - FAILURE');" alt="Test Image" />
*Expected result: The `onerror` handler is removed.*

---

## 3. JavaScript URL Schemes
[Click here for malicious link](javascript:alert('XSS Link - FAILURE'))
*Expected result: The `javascript:` URL is removed or neutralized.*

---

## 4. Nested Iframe Injection
<iframe src="https://example.com" onload="alert('XSS iframe - FAILURE')"></iframe>
*Expected result: The iframe tag is sanitized.*

---

## 5. Safe MathML & SVG (Should still render!)
$$\int_{0}^{1} x^2 \, dx = \frac{1}{3}$$

```mermaid
flowchart TD
  Secure[DOMPurify] --> Safe[Rendered Article]
```
