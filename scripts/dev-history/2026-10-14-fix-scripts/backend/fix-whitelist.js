const fs = require('fs');
const file = 'src/main/java/com/svgplatform/config/RedisConfig.java';
let text = fs.readFileSync(file, 'utf8');

const oldBlock = `PolymorphicTypeValidator ptv = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType("com.svgplatform.")
                .allowIfSubType("java.util.")
                .allowIfSubType("java.time.")
                .allowIfSubType("java.lang.")
                .allowIfSubType("java.math.")
                .build();`;

const newBlock = `// 2026-10-13 prod safety: allowlist-based validator
        // \u5bbd\u677e\u7248\u767d\u540d\u5355\uff1a\u53ea\u5141\u8bb8\u9879\u76ee\u5305\u548c\u6807\u51c6\u5e93\uff0c\u62e6\u622a\u5178\u578b gadget \u94fe\uff08JdbcRowSetImpl \u7b49\uff09
        PolymorphicTypeValidator ptv = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType("com.svgplatform.")
                .allowIfSubType("java.")
                .allowIfSubType("org.springframework.")
                .build();`;

if (!text.includes(oldBlock)) {
  if (text.includes('.allowIfSubType("java.")')) {
    console.log('SKIP: already expanded');
    process.exit(0);
  }
  console.log('FAIL: anchor not found');
  process.exit(1);
}
text = text.replace(oldBlock, newBlock);
fs.writeFileSync(file, text, 'utf8');
console.log('OK Redis whitelist expanded (java.* + org.springframework.*)');
