# Markdown Features Regression Test

## Task Lists
- [x] Completed task 1
- [ ] Incomplete task 2
- [x] Completed task 3

## Code Stash Protection
Inline code with dollar signs: `$USER` and `$HOME` should not turn into math equations!
Inline code with emoji tags: `:rocket:` and `:check:` should not turn into emojis!

```bash
# Code block with variable syntax
export PATH="$PATH:/usr/local/bin"
echo "Price is $100"
```

```python
# Code block with emoji string literal
print(":rocket: launching app")
```

## Duplicate Headings Slug Test
### Getting Started
First section content.

### Getting Started
Second section with identical title (should get slug `getting-started-1`).

## Multiple Diagrams (Marker Collision Test)

### Diagram A
```mermaid
flowchart LR
  Step1[Start] --> Step2[Process]
```

### Diagram B
```mermaid
flowchart TD
  Alpha[Alpha] --> Beta[Beta]
```
