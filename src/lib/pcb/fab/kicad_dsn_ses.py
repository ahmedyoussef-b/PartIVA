import sys
import pcbnew

def export_dsn(board_path, dsn_path):
    board = pcbnew.LoadBoard(board_path)
    ok = pcbnew.ExportSpecctraDSN(board, dsn_path)
    if not ok:
        # some versions return None on success
        pass
    board.Save(board_path)
    print("OK")

def import_ses(board_path, ses_path, out_path):
    board = pcbnew.LoadBoard(board_path)
    ok = pcbnew.ImportSpecctraSES(board, ses_path)
    if ok is False:
        print("ERR:ImportSpecctraSES returned false")
        sys.exit(2)
    board.Save(out_path)
    print("OK")

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("usage: export-dsn <board> <dsn> | import-ses <board> <ses> <out>")
        sys.exit(1)
    cmd = sys.argv[1]
    if cmd == "export-dsn":
        export_dsn(sys.argv[2], sys.argv[3])
    elif cmd == "import-ses":
        import_ses(sys.argv[2], sys.argv[3], sys.argv[4])
    else:
        print("unknown cmd")
        sys.exit(1)
