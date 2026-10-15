const fs = require('fs');
const file = 'src/main/java/com/svgplatform/config/RedisConfig.java';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('BasicPolymorphicTypeValidator')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

// 1. 替换 import
const oldImp = 'import com.fasterxml.jackson.databind.jsontype.impl.LaissezFaireSubTypeValidator;';
const newImp = 'import com.fasterxml.jackson.databind.jsontype.BasicPolymorphicTypeValidator;\nimport com.fasterxml.jackson.databind.jsontype.PolymorphicTypeValidator;';
if (!text.includes(oldImp)) {
  console.log('FAIL: old import not found');
  process.exit(1);
}
text = text.replace(oldImp, newImp);
console.log('OK 3a import swapped');

// 2. 替换 activateDefaultTyping 调用
const oldCall = `mapper.activateDefaultTyping(
                LaissezFaireSubTypeValidator.instance,
                ObjectMapper.DefaultTyping.NON_FINAL,
                JsonTypeInfo.As.PROPERTY
        );`;
const newCall = `// 2026-10-13 prod safety: allowlist-based type validator, blocks gadget RCE.
        PolymorphicTypeValidator ptv = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType("com.svgplatform.")
                .allowIfSubType("java.util.")
                .allowIfSubType("java.time.")
                .allowIfSubType("java.lang.")
                .allowIfSubType("java.math.")
                .build();
        mapper.activateDefaultTyping(
                ptv,
                ObjectMapper.DefaultTyping.NON_FINAL,
                JsonTypeInfo.As.PROPERTY
        );`;

if (!text.includes(oldCall)) {
  console.log('FAIL: activateDefaultTyping anchor not found');
  process.exit(1);
}
text = text.replace(oldCall, newCall);
console.log('OK 3b activateDefaultTyping uses BasicPolymorphicTypeValidator');

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 3/3 Redis whitelist');
