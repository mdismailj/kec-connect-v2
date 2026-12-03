from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

def change_word_styles(file_path, output_path):
    try:
        # Load the Word document
        doc = Document(file_path)

        # Loop through all paragraphs
        for para in doc.paragraphs:
            # Change font name, size, and color
            for run in para.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(14)
                run.font.color.rgb = RGBColor(0, 102, 204)  # Blue

            # Change paragraph alignment
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER

        # Save the modified document
        doc.save(output_path)
        print(f"Styles updated successfully! Saved as: {output_path}")

    except Exception as e:
        print(f"Error: {e}")

# Example usage
if __name__ == "__main__":
    change_word_styles("input.docx", "output.docx")