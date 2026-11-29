fn main() {
    // MinGW auto-exports every global symbol pulled in from static libraries
    // when linking the desktop `cdylib` (`*_lib.dll`). PE/COFF export ordinals
    // are 16-bit, so a heavy dependency tree can overflow 65535 symbols and
    // fail with `export ordinal too large`. Hiding archive symbols leaves only
    // this crate's exports. The desktop executable links the `rlib`, so this
    // does not change runtime behaviour. MSVC has no such auto-export
    // behaviour and rejects the `-Wl,` flag.
    if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("gnu") {
        println!("cargo::rustc-link-arg=-Wl,--exclude-libs=ALL");
    }

    tauri_build::build()
}
