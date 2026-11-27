-- Discord avatar and banner (image hashes from Discord), used as default pictures
ALTER TABLE users ADD COLUMN discord_avatar TEXT;
ALTER TABLE users ADD COLUMN discord_banner TEXT;
