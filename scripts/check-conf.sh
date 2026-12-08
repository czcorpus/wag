CPATH=${CONFIG_PATH:-./conf}
SCPATH=${SERVER_CONF:-${CPATH}/server.json}
ajv --allow-union-types --all-errors -s ./conf/server-schema.json -d $SCPATH
ajv --allow-union-types -s ./conf/wdglance-schema.json -d $CPATH/wdglance.json
LAYOUTS_PATH=$(node -pe 'const p=JSON.parse(fs.readFileSync("'$CPATH'/wdglance.json", "utf8")).layouts; typeof p === "string" ? p : typeof p')
if test -f $LAYOUTS_PATH 2> /dev/null; then ajv -s ./conf/layouts-schema.json -d $LAYOUTS_PATH ; else echo "layouts file ($LAYOUTS_PATH) not found"; fi
TILES_PATH=$(node -pe 'const p=JSON.parse(fs.readFileSync("'$CPATH'/wdglance.json", "utf8")).tiles; typeof p === "string" ? p : typeof p')
if test -f $TILES_PATH 2> /dev/null; then ajv --allow-union-types -s ./conf/tiles-schema.json -d $TILES_PATH ; else echo "tiles file ($TILES_PATH) not found"; fi
# themes are always loaded from ./conf/themes (one theme per file)
for THEME_FILE in ./conf/themes/*.json; do
    if test -f "$THEME_FILE"; then ajv -s ./conf/themes-schema.json -d "$THEME_FILE" ; else echo "no theme files found in ./conf/themes"; fi
done
DATA_READABILITY_PATH=$(node -pe 'const p=JSON.parse(fs.readFileSync("'$CPATH'/wdglance.json", "utf8")).dataReadability; typeof p === "string" ? p : typeof p')
if test -f $DATA_READABILITY_PATH 2> /dev/null; then ajv -s ./conf/dataReadability-schema.json -d $DATA_READABILITY_PATH ; else echo "dataReadability file ($DATA_READABILITY_PATH) not found"; fi